'use strict';

const functions = require('firebase-functions');
const https = require('https');
const querystring = require('querystring');

module.exports = function (e) {
    e.verifyTurnstile = functions.https.onCall((data) => {
        const cloudflare = functions.config().cloudflare || {};
        const secret = cloudflare.turnstile_secret;
        const expectedHostname = (cloudflare.turnstile_hostname || 'tuamaeaquelaursa.com').toLowerCase();
        const token = data && data.token;

        if (typeof token !== 'string' || token.length === 0 || token.length > 2048) {
            throw new functions.https.HttpsError('invalid-argument', 'Token de verificação inválido.');
        }

        if (!secret) {
            throw new functions.https.HttpsError('failed-precondition', 'A chave secreta do Cloudflare Turnstile não está configurada.');
        }

        const payload = querystring.stringify({
            secret: secret,
            response: token,
        });

        return new Promise((resolve, reject) => {
            const request = https.request({
                hostname: 'challenges.cloudflare.com',
                path: '/turnstile/v0/siteverify',
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Content-Length': Buffer.byteLength(payload),
                },
            }, (response) => {
                let body = '';
                response.setEncoding('utf8');
                response.on('data', chunk => body += chunk);
                response.on('end', () => {
                    let verification;

                    try {
                        verification = JSON.parse(body);
                    } catch (error) {
                        console.error('Resposta inválida do Cloudflare Siteverify:', error);
                        reject(new functions.https.HttpsError('internal', 'Não foi possível confirmar a verificação de segurança.'));
                        return;
                    }

                    const hostname = String(verification.hostname || '').toLowerCase();
                    if (response.statusCode < 200 || response.statusCode >= 300 || !verification.success || hostname !== expectedHostname) {
                        console.warn('Cloudflare Turnstile recusou a verificação:', {
                            hostname: hostname,
                            errorCodes: verification['error-codes'] || [],
                        });
                        reject(new functions.https.HttpsError('permission-denied', 'A verificação de segurança não foi aprovada.'));
                        return;
                    }

                    resolve({
                        success: true,
                        hostname: hostname,
                    });
                });
            });

            request.setTimeout(10000, () => request.destroy(new Error('Tempo limite ao validar o Cloudflare Turnstile.')));
            request.on('error', (error) => {
                console.error('Erro ao consultar o Cloudflare Siteverify:', error);
                reject(new functions.https.HttpsError('unavailable', 'Não foi possível validar a verificação de segurança agora.'));
            });
            request.write(payload);
            request.end();
        });
    });
};
