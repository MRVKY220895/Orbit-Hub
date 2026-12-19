import { formatMoney, getActiveCurrency } from '../../../../core/currency';
import { logDiagnostic } from '../../../../core/diagnostics';
export { GROCERY_CATS, STOCK_META, STOCK_ORDER } from './groceryMaster';

export const formatINR = (n: number) =>
  formatMoney(n || 0, getActiveCurrency(), { decimals: 0 });

export function playCookChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.82);
  } catch (err) {
    logDiagnostic('homeShop.playCookChime', err);
  }
}
