import { describe, expect, test } from 'vitest';

import { createSystemPrompt } from './prompts';

describe('createSystemPrompt', () => {
  test('provides appointment, cash payment, and physical location details', () => {
    const systemPrompt = createSystemPrompt([]);

    expect(systemPrompt).toContain('7:00 to 18:00 Eastern Time (Florida)');
    expect(systemPrompt).toContain('therapeutic appointments with a therapist');
    expect(systemPrompt).toContain('$50.00 USD');
    expect(systemPrompt).toContain('paid in cash at the appointment');
  });

  test('instructs the assistant not to invent openings or undocumented services', () => {
    const systemPrompt = createSystemPrompt([]);

    expect(systemPrompt).toContain(
      'Do not claim that a specific slot is available',
    );
    expect(systemPrompt).toContain(
      'Do not invent additional services, appointment details, or business policies',
    );
  });
});
