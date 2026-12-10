/**
 * Neutralise une valeur venue de l'utilisateur avant de l'écrire dans les journaux :
 * les caractères de contrôle (dont les retours à la ligne) et les séparateurs de ligne
 * Unicode sont remplacés par leur échappement, pour qu'elle ne puisse pas forger de fausses lignes.
 */
export function sanitizeForLog(value: string): string {
    return value.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);
}
