

export function toDatePart(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toTimePart(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Safe basic arithmetic evaluator for quick calculator expressions like "450+180*2" */
export function safeEvalCalc(expr: string): number | null {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
  if (!cleaned || !/^[0-9.+\-*/()]+$/.test(cleaned)) return null;
  try {
    // Tokenize numbers and operators (+, -, *, /)
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/])/g);
    if (!tokens || tokens.length === 0) return null;
    // Pass 1: handle * and /
    const stack: (number | string)[] = [];
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      if ((tok === '*' || tok === '/') && stack.length > 0 && i + 1 < tokens.length) {
        const prev = Number(stack.pop());
        const next = Number(tokens[i + 1]);
        if (Number.isNaN(prev) || Number.isNaN(next)) return null;
        if (tok === '/' && next === 0) return null;
        stack.push(tok === '*' ? prev * next : prev / next);
        i += 2;
      } else {
        stack.push(tok === '+' || tok === '-' ? tok : Number(tok));
        i += 1;
      }
    }
    // Pass 2: handle + and -
    let result = Number(stack[0]);
    if (Number.isNaN(result)) return null;
    for (let j = 1; j < stack.length; j += 2) {
      const op = stack[j];
      const val = Number(stack[j + 1]);
      if (Number.isNaN(val)) return null;
      if (op === '+') result += val;
      else if (op === '-') result -= val;
    }
    if (!Number.isFinite(result)) return null;
    return Math.round(result * 100) / 100;
  } catch {
    return null;
  }
}
