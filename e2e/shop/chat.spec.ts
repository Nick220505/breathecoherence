import { eq } from 'drizzle-orm';

import { chatUsage } from '@/features/chat/schema';
import type { Order } from '@/features/orders/schema';

import { expect, test } from '../fixtures';
import {
  ASSISTANT_INTERRUPTION,
  ASSISTANT_OUTAGE,
  ORDERS_QUESTION,
  SLOW_ANSWER,
} from '../services/settings';
import { seedOfLife } from '../support/catalog';
import { createOrder, db } from '../support/database';

test('the assistant answers and recommends a product', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  await expect(
    page.getByText('Welcome to the Breathe Coherence assistant!'),
  ).toBeVisible();

  const input = page.getByPlaceholder('Type your message...');
  await input.fill(`Tell me about the product ${seedOfLife.id}`);
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(page.getByText(/^You asked:/)).toBeVisible();
  await expect(page.getByText('Recommended Products:')).toBeVisible();
  await page
    .getByRole('link', { name: `View Details: ${seedOfLife.name}` })
    .click();
  await expect(page).toHaveURL(`/en/store/product/${seedOfLife.id}`);
});

test('the answer appears while the assistant writes it', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  const input = page.getByPlaceholder('Type your message...');
  await input.fill(`${SLOW_ANSWER} with the product ${seedOfLife.id}`);
  await input.press('Enter');

  await expect(page.getByText(/^You asked:/)).toBeVisible();
  await expect(input).toBeDisabled();
  await expect(page.getByText('Recommended Products:')).toBeHidden();

  await expect(page.getByText('Recommended Products:')).toBeVisible();
  await expect(page.getByText(/^You asked:/)).toHaveCount(1);
  await expect(input).toBeFocused();
});

test('the chat removes an answer that stops halfway', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  const input = page.getByPlaceholder('Type your message...');
  await input.fill(ASSISTANT_INTERRUPTION);
  await input.press('Enter');

  await expect(
    page.getByText('The assistant is temporarily unavailable.'),
  ).toBeVisible();
  await expect(page.getByText(/^You asked:/)).toBeHidden();
  await expect(input).toHaveValue(ASSISTANT_INTERRUPTION);
});

test('the chat shows the page behind it when a phone opens a product', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  const input = page.getByPlaceholder('Type your message...');
  await input.fill(`Tell me about the product ${seedOfLife.id}`);
  await input.press('Enter');
  await page
    .getByRole('link', { name: `View Details: ${seedOfLife.name}` })
    .click();

  await expect(page).toHaveURL(`/en/store/product/${seedOfLife.id}`);
  await expect(input).toBeHidden();

  await page.getByRole('button', { name: 'Open chat' }).click();
  await expect(page.getByText(/^You asked:/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(input).toBeHidden();
  await expect(page.getByRole('button', { name: 'Open chat' })).toBeFocused();
});

test('a signed in customer starts a new conversation', async ({
  page,
  customer,
}) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  const input = page.getByPlaceholder('Type your message...');
  await input.fill(`I am ${customer.name}`);
  await input.press('Enter');
  await expect(page.getByText(/^You asked:/)).toBeVisible();

  await page.getByRole('button', { name: 'New conversation' }).click();
  await expect(page.getByText(/^You asked:/)).toBeHidden();
  await page.getByRole('button', { name: 'Close chat' }).click();
  await expect(input).toBeHidden();
});

test('the chat explains that the assistant is not available', async ({
  page,
}) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  await page.getByPlaceholder('Type your message...').fill(ASSISTANT_OUTAGE);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(
    page.getByText('The assistant is temporarily unavailable.'),
  ).toBeVisible();
});

test('the assistant knows the orders of the customer', async ({
  page,
  customer,
}) => {
  const states: [Partial<Order>, string][] = [
    [{ status: 'PENDING' }, '"Pending" in English'],
    [{ status: 'PENDING', paymentMethod: 'CARD' }, 'Payment not completed'],
    [
      {
        status: 'PENDING',
        paymentMethod: 'PAYPAL',
        paidWithoutStockAt: new Date(),
      },
      'Paid, out of stock',
    ],
    [{ status: 'PAID', paymentMethod: 'CARD' }, 'the payment was received'],
    [{ status: 'SHIPPED' }, 'the order was shipped'],
    [{ status: 'RETURNED' }, 'the return was approved'],
    [{ status: 'CANCELLED' }, 'the order was cancelled'],
  ];
  for (const [values] of states)
    await createOrder({ ...values, userId: customer.id });

  for (const totalOrders of [states.length, 11]) {
    const answer = await page.request.post('/api/chat?locale=es', {
      data: { message: ORDERS_QUESTION, chatHistory: [] },
    });
    const lastEvent = (await answer.text()).trimEnd().split('\n').at(-1);
    const { response } = JSON.parse(lastEvent ?? '').answer;
    if (totalOrders === states.length)
      for (const [, text] of states) expect(response).toContain(text);
    else expect(response.split('\n')).toHaveLength(10);
    for (let count = states.length; count < 11; count += 1)
      await createOrder({ userId: customer.id });
  }
});

test('each person has a limit of messages', async ({ page, customer }) => {
  const now = new Date();
  await db.insert(chatUsage).values({
    sender: `user:${customer.id}`,
    messageCount: 30,
    periodStartedAt: now,
  });
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  const input = page.getByPlaceholder('Type your message...');
  await input.fill('One more');
  await input.press('Enter');
  await expect(
    page.getByText(/^You have sent many messages in a short time/),
  ).toBeVisible();

  await db.delete(chatUsage).where(eq(chatUsage.sender, `user:${customer.id}`));
  await db.insert(chatUsage).values({
    sender: `user:${customer.id}:day`,
    messageCount: 100,
    periodStartedAt: now,
  });
  await input.fill('Another one');
  await input.press('Enter');
  await expect(
    page.getByText(/^You have sent many messages today/),
  ).toBeVisible();
});

test('the chat explains that there is no connection', async ({ page }) => {
  await page.route('**/api/chat*', (route) => route.abort());
  await page.goto('/en');
  await page.getByRole('button', { name: 'Open chat' }).click();
  const input = page.getByPlaceholder('Type your message...');
  await input.fill('Is anybody there?');
  await input.press('Enter');
  await expect(
    page.getByText(/^We could not answer your message/),
  ).toBeVisible();

  await page.unroute('**/api/chat*');
  await input.fill('And now?');
  await input.press('Enter');
  await expect(page.getByText(/^You asked:/)).toBeVisible();
});

test('the assistant also answers from an IPv6 address', async ({ request }) => {
  for (const address of ['2001:db8::1', '2001:db8:0:0:1:2:3:4']) {
    const answer = await request.post('/api/chat', {
      data: { message: 'Hello', chatHistory: [] },
      headers: { 'x-forwarded-for': address, 'x-real-ip': address },
    });
    await expect(answer).toBeOK();
  }
  const empty = await request.post('/api/chat', { data: { message: '' } });
  expect(empty.status()).toBe(400);
});
