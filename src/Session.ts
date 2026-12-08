/**
 * Sessie-informatie, enkel in het geheugen.
 *
 * Vroeger werd hier een willekeurig bezoekers-id in localStorage ("SessionJS")
 * bewaard. Dat id werd nergens gebruikt en is niet nodig om de app te laten
 * werken, dus we bewaren het niet meer en ruimen een oud exemplaar op.
 */
export class Session {
    private static readonly LEGACY_KEY = 'SessionJS';
    private sessionId: string;

    constructor() {
        try {
            localStorage.removeItem(Session.LEGACY_KEY);
        } catch {
            // Geen opslag beschikbaar: niets op te ruimen.
        }
        this.sessionId = this.generateRandomBase64String(22);
    }

    private generateRandomBase64String(length: number): string {
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += characters[Math.floor(Math.random() * characters.length)];
        }
        return result;
    }

    public getSessionId(): string {
        return this.sessionId;
    }
}
