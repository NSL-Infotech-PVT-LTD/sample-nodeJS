require('dotenv').config();
const crypto = require('crypto');
const axios = require('axios');
const { User, DeviceToken } = require('../../models');
const firebaseService = require('../../config/services/firebaseService');

/**
 * Verify SumSub webhook HMAC-SHA256 signature.
 * SumSub signs the raw body with the webhook-specific secret key
 * (configured in SumSub Dashboard) and sends the digest in X-Payload-Digest header.
 */
function verifySumSubSignature(rawBody, receivedDigest) {
    const secret = process.env.SUMSUB_WEBHOOK_SECRET;
    if (!secret) {
        console.error('SumSub webhook: SUMSUB_WEBHOOK_SECRET is not set');
        return false;
    }
    const expectedDigest = crypto
        .createHmac('sha256', secret)
        .update(rawBody)
        .digest('hex');
    return expectedDigest === receivedDigest;
}

/**
 * Derive a human-readable rejection reason from SumSub rejectLabels.
 * SumSub sends an array of string labels, e.g. ["FORGERY", "DOCUMENT_DAMAGED"].
 */
function parseRejectReason(reviewResult) {
    const labels = reviewResult?.rejectLabels || [];
    const clientComment = reviewResult?.clientComment || null;
    const moderationComment = reviewResult?.moderationComment || null;

    const labelMessages = {
        FORGERY: 'Document suspected as forgery',
        DOCUMENT_DAMAGED: 'Document is damaged',
        DOCUMENT_EXPIRED: 'Document is expired',
        SCREENSHOT: 'Screenshot submitted instead of real document',
        DUPLICATE: 'Duplicate applicant detected',
        NOT_DOCUMENT: 'Submitted image is not a valid document',
        SELFIE_MISMATCH: 'Selfie does not match document photo',
        LOW_QUALITY: 'Image quality is too low',
        FACE_MATCH: 'Face does not match',
        BAD_LIGHTING: 'Bad lighting in image',
        BLURRY: 'Image is blurry',
        UNSUPPORTED_LANGUAGE: 'Document language not supported',
        DATA_MISMATCH: 'Document data mismatch',
        WRONG_USER_REGION: 'Document is from wrong region',
    };

    if (labels.length > 0) {
        const readable = labels.map(l => labelMessages[l] || l).join('; ');
        return clientComment ? `${readable}. ${clientComment}` : readable;
    }

    return clientComment || moderationComment || 'Verification failed';
}

/**
 * Send a push notification to all devices of a user.
 * Failures are swallowed so they never break the webhook response.
 */
async function sendKycPushNotification(userId, title, body, extraData = {}) {
    try {
        const userTokens = await DeviceToken.findAll({
            where: { user_id: userId },
            attributes: ['device_token'],
        });

        if (userTokens.length === 0) return;

        const tokens = userTokens.map(t => t.device_token);

        await firebaseService.sendToMultipleDevices(
            tokens,
            { title, body },
            {
                action: 'kyc_status',
                ...extraData,
                timestamp: new Date().toISOString(),
            },
            'kyc_status',
            userId
        );

        console.log(`SumSub push notification sent to userId=${userId}: "${title}"`);
    } catch (notifyError) {
        console.error('SumSub push notification error:', notifyError);
        // Never let notification failures bubble up
    }
}

const SUMSUB_BASE_URL = 'https://api.sumsub.com';

/**
 * Generic SumSub API request for JSON endpoints.
 */
async function sumsubRequest(method, path, body = null) {
    const ts = Math.floor(Date.now() / 1000).toString();
    const bodyStr = body ? JSON.stringify(body) : '';
    const signatureString = ts + method.toUpperCase() + path + bodyStr;
    const signature = crypto
        .createHmac('sha256', process.env.SUMSUBSECRETKEY)
        .update(signatureString)
        .digest('hex');

    const headers = {
        'X-App-Token': process.env.SUMSUBTOKEN,
        'X-App-Access-Ts': ts,
        'X-App-Access-Sig': signature,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
    };

    try {
        const response = await axios({
            method,
            url: SUMSUB_BASE_URL + path,
            data: bodyStr || undefined,
            headers,
        });
        return response.data;
    } catch (err) {
        const errorData = err.response?.data || {};
        const error = new Error(errorData.description || `SumSub API error: ${err.response?.status || err.message}`);
        error.status = err.response?.status || 500;
        error.details = errorData;
        throw error;
    }
}

/**************** SumSub Webhook Handler *************/
async function handleSumSubWebhook(req, res) {
    try {
        // Raw body (set by express.raw middleware in app.js)
        const rawBody = req.body;
        const receivedDigest = req.headers['x-payload-digest'];
        console.log('SumSub webhook rawBody*****************:', rawBody);
        console.log('SumSub webhook receivedDigest*****************:', receivedDigest);
        // ── 1. Verify signature ────────────────────────────────────────────────────
        if (!receivedDigest) {
            console.warn('SumSub webhook: missing X-Payload-Digest header');
            return res.status(400).json({ error: 'Missing webhook signature' });
        }

        if (!verifySumSubSignature(rawBody, receivedDigest)) {
            console.warn('SumSub webhook: invalid signature — possible tampered request');
            return res.status(401).json({ error: 'Invalid webhook signature' });
        }

        // ── 2. Parse JSON payload ──────────────────────────────────────────────────
        let payload;
        let checkDocType;
        try {
            payload = JSON.parse(rawBody.toString('utf8'));

            const { applicantId } = payload;

            if (applicantId) {
                try {
                    const applicantData = await sumsubRequest('GET', `/resources/applicants/${applicantId}/one`);
                    checkDocType = applicantData?.info?.idDocs?.[0]?.idDocType;
                    console.log(`SumSub Webhook: applicantId=${applicantId} | docType=${checkDocType}`);
                } catch (apiError) {
                    console.error('SumSub Webhook: Failed to fetch applicant data:', apiError.message);
                }
            }
        } catch (e) {
            console.error('SumSub webhook: failed to parse JSON body');
            return res.status(400).json({ error: 'Invalid JSON payload' });
        }
        console.log('SumSub webhook payload*****************:', payload);

        const { type, externalUserId, reviewResult } = payload;
        console.log(`SumSub webhook | type: ${type} | userId: ${externalUserId}`);

        // ── 3. Only process events that have an externalUserId ────────────────────
        if (!externalUserId) {
            console.warn('SumSub webhook: no externalUserId in payload, skipping');
            return res.status(200).json({ message: 'No userId, skipping' });
        }

        const user = await User.findByPk(externalUserId);
        if (!user) {
            console.warn(`SumSub webhook: user ${externalUserId} not found, skipping`);
            return res.status(200).json({ message: 'User not found, skipping' });
        }

        // ── 4. Handle each event type ─────────────────────────────────────────────
        switch (type) {

            // Applicant submitted / pending AI review
            case 'applicantPending':
            case 'applicantCreated': {
                await user.update({
                    govt_id_status: 'under_review',
                    govt_id_rejection_reason: null,
                });
                console.log(`SumSub: userId=${externalUserId} → under_review`);

                await sendKycPushNotification(
                    externalUserId,
                    'ID Verification Under Review',
                    'Your government ID has been submitted and is now under review. We will notify you once the process is complete.',
                    { status: 'under_review' }
                );
                break;
            }

            // Applicant placed on hold (manual review queue)
            case 'applicantOnHold': {
                await user.update({
                    govt_id_status: 'under_review',
                    govt_id_rejection_reason: 'Your ID verification is currently being reviewed by our team. This may take a little longer than usual.',
                });
                console.log(`SumSub: userId=${externalUserId} → under_review (on hold)`);

                await sendKycPushNotification(
                    externalUserId,
                    'ID Verification In Progress',
                    'Your ID verification is currently being reviewed by our team. This may take a little longer than usual.',
                    { status: 'under_review' }
                );
                break;
            }

            // Final review result (GREEN = approved, RED = rejected/duplicate)
            case 'applicantReviewed': {
                const reviewAnswer = reviewResult?.reviewAnswer;
                const rejectLabels = reviewResult?.rejectLabels || [];

                if (reviewAnswer === 'GREEN') {

                    // ✅ Approved
                    const updateData = {
                        is_govt_id_verified: true,
                        govt_id_status: 'approved',
                        govt_id_rejection_reason: null,
                    };

                    if (checkDocType === 'DRIVERS') {
                        updateData.is_driver_verified = true;
                    }

                    if (checkDocType === 'PASSPORT') {
                        updateData.is_passport_verified = true;
                    }

                    await user.update(updateData);
                    console.log(`SumSub: userId=${externalUserId} → APPROVED`);

                    await sendKycPushNotification(
                        externalUserId,
                        'ID Verification Approved ✅',
                        'Congratulations! Your government ID has been successfully verified.',
                        { status: 'approved' }
                    );

                } else if (reviewAnswer === 'RED') {
                    const isDuplicate = rejectLabels.includes('DUPLICATE');
                    const reason = parseRejectReason(reviewResult);

                    if (isDuplicate) {
                        // 🔄 Duplicate applicant

                        let updateData = {
                            govt_id_status: 'duplicate',
                            govt_id_rejection_reason: reason,
                        };

                        if (checkDocType === 'DRIVERS') {
                            updateData.is_driver_verified = false;
                        }

                        if (checkDocType === 'PASSPORT') {
                            updateData.is_passport_verified = false;
                        }

                        await user.update(updateData);
                        console.log(`SumSub: userId=${externalUserId} → DUPLICATE | reason: ${reason}`);

                        await sendKycPushNotification(
                            externalUserId,
                            'ID Verification Issue',
                            'Your ID verification could not be completed because a duplicate account was detected. Please contact support for assistance.',
                            { status: 'duplicate', reason }
                        );
                    } else {
                        // ❌ Rejected
                        let updateData = {
                            govt_id_status: 'rejected',
                            govt_id_rejection_reason: reason,
                        };

                        if (checkDocType === 'DRIVERS') {
                            updateData.is_driver_verified = false;
                        }

                        if (checkDocType === 'PASSPORT') {
                            updateData.is_passport_verified = false;
                        }

                        await user.update(updateData);

                        console.log(`SumSub: userId=${externalUserId} → REJECTED | reason: ${reason}`);

                        await sendKycPushNotification(
                            externalUserId,
                            'ID Verification Rejected ❌',
                            `Your ID verification was not successful. Reason: ${reason}. Please resubmit with a valid document.`,
                            { status: 'rejected', reason }
                        );
                    }
                }
                break;
            }

            // Applicant reset (can re-submit)
            case 'applicantReset': {
                let updateData = {
                    govt_id_status: null,
                    govt_id_rejection_reason: null,
                };

                if (checkDocType === 'DRIVERS') {
                    updateData.is_driver_verified = false;
                }

                if (checkDocType === 'PASSPORT') {
                    updateData.is_passport_verified = false;
                }

                await user.update(updateData);

                console.log(`SumSub: userId=${externalUserId} → RESET`);

                await sendKycPushNotification(
                    externalUserId,
                    'ID Verification Reset',
                    'Your ID verification has been reset. You can now resubmit your documents for verification.',
                    { status: 'reset' }
                );
                break;
            }

            default: {
                console.log(`SumSub webhook: unhandled event type "${type}", skipping`);
            }
        }

        // ── 5. Always respond 200 so SumSub doesn't retry ─────────────────────────
        return res.status(200).json({ message: 'Webhook received' });

    } catch (error) {
        console.error('SumSub webhook error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}

module.exports = { handleSumSubWebhook };
