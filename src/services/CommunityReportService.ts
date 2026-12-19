export type SpamCategory = 'spam' | 'telemarketer' | 'scam' | 'robocall';

const E164_REGEX = /^\+[1-9]\d{6,14}$/;
const DEFAULT_ISSUES_BASE_URL =
  'https://github.com/jhonsu01/OpenCallShield/issues/new';

export function isValidE164(phoneNumber: string): boolean {
  return E164_REGEX.test(phoneNumber.trim());
}

/**
 * Builds a moderated GitHub Issue URL containing ONLY the validated E.164 number
 * and category tag. Never includes contact names, call logs, or personal metadata.
 */
export function buildCommunityReportIssueUrl(
  e164Number: string,
  category: SpamCategory,
  issuesBaseUrl: string = DEFAULT_ISSUES_BASE_URL,
): string | null {
  const clean = e164Number.trim();
  if (!isValidE164(clean)) {
    return null;
  }
  const payload = JSON.stringify(
    [
      {
        number: clean,
        reports: 1,
        tag: category,
      },
    ],
    null,
    2,
  );
  const title = `[Spam Report] ${clean} (${category})`;
  const body = [
    '### Community Spam Report',
    '',
    'Submitted via Arunijone Phone (for maintainer review before merging into `spam_numbers.json`).',
    '',
    '```json',
    payload,
    '```',
  ].join('\n');

  return `${issuesBaseUrl}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
