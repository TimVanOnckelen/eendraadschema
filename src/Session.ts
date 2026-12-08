/**
 * Sessie-object.
 *
 * Vroeger werd hier een willekeurige, blijvende ID in localStorage bewaard
 * ("SessionJS"). Die werd nergens gebruikt, maar een blijvende unieke
 * identificatie is onder de ePrivacy-regels niet "strikt noodzakelijk".
 * De ID leeft nu enkel in het geheugen en de oude sleutel wordt opgeruimd.
 */
export class Session {
    private static readonly legacySessionKey: string = 'SessionJS';
    private sessionId: string;

    constructor() {
        this.sessionId = this.generateRandomBase64String(22);
        try {
            localStorage.removeItem(Session.legacySessionKey);
        } catch {
            // localStorage niet beschikbaar (bv. private modus): niets op te ruimen
        }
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

    /** Er wordt niet meer bijgehouden of iemand de site eerder bezocht. */
    public isNewUser(): boolean {
        return false;
    }
}
