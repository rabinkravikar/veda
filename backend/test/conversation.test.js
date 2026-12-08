import assert from 'node:assert/strict';
import { test } from 'node:test';
import app from '../src/app.js';
import { memoryStore } from '../src/utils/seedData.js';
import { signAccessToken } from './helpers/auth.js';

const signed = (id, role = 'user') => signAccessToken({
  _id: id,
  email: `${id}@example.test`,
  role,
  fullName: id,
});


test('chat is participant-scoped, text-only, and cannot open unpaid booking threads', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const apiBase = `http://127.0.0.1:${server.address().port}/api/v1`;
  const base = `${apiBase}/conversations`;

  const conversationId = 'conversation-test-privacy';
  const bookingId = 'booking-test-no-payment';
  const conversation = {
    _id: conversationId,
    participants: ['chat-user-a', 'chat-user-b'],
    relatedBooking: 'historical-booking',
    messages: [{ _id: 'message-test-existing', sender: 'chat-user-b', senderName: 'chat-user-b', content: 'Existing message', attachments: [], readBy: [], sentAt: '2026-12-08T00:00:00.000Z' }],
    lastMessageAt: '2026-12-08T00:00:00.000Z',
  };
  const pendingBooking = {
    _id: bookingId,
    seeker: 'chat-user-a',
    panditProfile: 'chat-pandi-profile',
    status: 'requested',
    paymentStatus: 'not_configured',
  };
  const profile = { _id: 'chat-pandi-profile', user: 'chat-user-b', verificationStatus: 'verified' };
  memoryStore.conversations.push(conversation);
  memoryStore.bookings.push(pendingBooking);
  memoryStore.pandits.push(profile);

  try {
    const userA = { authorization: `Bearer ${signed('chat-user-a')}` };
    const outsider = { authorization: `Bearer ${signed('chat-user-outsider')}` };

    const ownHistory = await fetch(`${base}/${conversationId}/messages`, { headers: userA });
    assert.equal(ownHistory.status, 200);
    assert.equal((await ownHistory.json()).data.messages[0].content, 'Existing message');

    const privateHistory = await fetch(`${base}/${conversationId}/messages`, { headers: outsider });
    assert.equal(privateHistory.status, 403);

    const blockedSend = await fetch(`${base}/${conversationId}/messages`, {
      method: 'POST',
      headers: { ...outsider, 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'Should not be sent' }),
    });
    assert.equal(blockedSend.status, 403);

    const sent = await fetch(`${base}/${conversationId}/messages`, {
      method: 'POST',
      headers: { ...userA, 'content-type': 'application/json' },
      body: JSON.stringify({ content: '  Namaste, this is a text message.  ' }),
    });
    assert.equal(sent.status, 201);
    const sentBody = await sent.json();
    assert.equal(sentBody.data.content, 'Namaste, this is a text message.');
    assert.equal(conversation.messages.at(-1).sender, 'chat-user-a');

    const attachmentAttempt = await fetch(`${base}/${conversationId}/messages`, {
      method: 'POST',
      headers: { ...userA, 'content-type': 'application/json' },
      body: JSON.stringify({ content: 'File please', attachments: ['https://untrusted.example/file.pdf'] }),
    });
    assert.equal(attachmentAttempt.status, 503);
    assert.equal(conversation.messages.length, 2);

    const intakeUploadAttempt = await fetch(`${apiBase}/bookings/consultation/${bookingId}/documents/intake`, {
      method: 'POST',
      headers: { authorization: userA.authorization, 'content-type': 'application/pdf' },
      body: Buffer.from('%PDF-1.7\n'),
    });
    assert.equal(intakeUploadAttempt.status, 404);

    const documentReadAttempt = await fetch(`${apiBase}/bookings/consultation/${bookingId}/documents`, { headers: userA });
    assert.equal(documentReadAttempt.status, 404);

    const publicFileAttempt = await fetch(`${apiBase}/consultation-files/private-test.pdf`);
    assert.equal(publicFileAttempt.status, 404);

    const openUnpaid = await fetch(`${base}/bookings/${bookingId}`, {
      method: 'POST',
      headers: userA,
    });
    assert.equal(openUnpaid.status, 409);
    assert.equal(memoryStore.conversations.some((item) => item.relatedBooking === bookingId), false);
  } finally {
    memoryStore.conversations = memoryStore.conversations.filter((item) => item !== conversation);
    memoryStore.bookings = memoryStore.bookings.filter((item) => item !== pendingBooking);
    memoryStore.pandits = memoryStore.pandits.filter((item) => item !== profile);
  }
});
