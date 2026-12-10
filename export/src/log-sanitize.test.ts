import { describe, it, expect } from 'vitest';
import { sanitizeForLog } from './log-sanitize';

describe('sanitizeForLog', () => {
    it('should leave an ordinary URL unchanged', () => {
        const url = 'https://example.com/page?a=1&b=deux';
        expect(sanitizeForLog(url)).toBe(url);
    });

    it('should escape line breaks so that no fake log line can be forged', () => {
        const url = 'https://example.com/page\r\n[INFO] Faux message';
        const sanitized = sanitizeForLog(url);
        expect(sanitized).not.toMatch(/[\r\n]/);
        expect(sanitized).toBe('https://example.com/page\\u000d\\u000a[INFO] Faux message');
    });

    it('should escape other control characters and Unicode line separators', () => {
        expect(sanitizeForLog('a\tb\u001bc\u2028d\u2029e\u007f')).toBe('a\\u0009b\\u001bc\\u2028d\\u2029e\\u007f');
    });
});
