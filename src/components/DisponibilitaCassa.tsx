import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell,
} from 'recharts';
import { Struttura } from '../types';
import { euro, MONTHS_SHORT, ultimoMeseVisibile, labelPeriodo, AnnoMode } from '../utils/formatters';
import { isMovimentoInterno, contributoContanti } from '../utils/transazioni';

interface Props {
  strutture: Struttura[];
  selected: string;
  cutoff: number;
  mode: AnnoMode;
}

const TooltipCumulativo = ({ active, payload, label }: {
  active?: boolean;
  payload?: { value: number; payload: { delta: number } }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  const cum = payload[0].value;
  const delta = payload[0].payload.delta;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-xl text-sm">
      <p className="font-semibold text-white mb-1">{label}</p>
      <p className="text-emerald-400">Disponibile cumulativo: {euro(cum)}</p>
      <p className={delta >= 0 ? 'text-blue-400' : 'text-red-400'}>
        Questo mese: {delta >= 0 ? '+' : ''}{euro(delta)}
      </p>
    </div>
  );
};

const TooltipDelta = ({ active, payload, label }: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  const val = payload[0].value;
  return (
    <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 shadow-xl text-sm">
      <p className="font-semibold text-white mb-1">{label}</p>
      <p className={val >= 0 ? 'text-emerald-400' : 'text-red-400'}>
        Netto mese: {val >= 0 ? '+' : ''}{euro(val)}
      </p>
    </div>
  );
};

export default function DisponibilitaCassa({ strutture, selected, cutoff, mode }: Props) {
  const activeStrutture = selected === 'tutti'
    ? strutture
    : strutture.filter(s => s.id === selected);

  const totalBanca      = activeStrutture.reduce((s, st) => s + st.saldo.banca, 0);
  const totalCash       = activeStrutture.reduce((s, st) => s + st.saldo.cash, 0);
  const totalCassaforte = activeStrutture.reduce((s, st) => s + st.saldo.cassaforte, 0);
  const totalPostepay   = activeStrutture.reduce((s, st) => s + st.saldo.postepay, 0);
  const totale = totalBanca + totalCash + totalCassaforte + totalPostepay;

  // Calcola delta mensile e cumulativo dalle transazioni, esclusi i movimenti
  // interni: vedi isMovimentoInterno, che riconosce entrambi i lati di un
  // giroconto e non solo quello scritto con la parola "trasferimento".
  const deltaPerMese: Record<number, number> = {};
  activeStrutture.flatMap(s => s.transazioni)
    .filter(t => !isMovimentoInterno(t))
    .forEach(t => {
      deltaPerMese[t.indice] = (deltaPerMese[t.indice] || 0) + t.entrata - t.uscita;
    });

  // Su un anno futuro il consuntivo è a zero, ma i movimenti già registrati
  // (saldi di apertura, caparre) vanno comunque mostrati.
  const fine = ultimoMeseVisibile(
    cutoff,
    Object.keys(deltaPerMese).filter(k => deltaPerMese[Number(k)] !== 0).map(Number),
  );

  // Quanto ogni struttura immette nella cassa contanti comune: incassi meno
  // spese in contanti, al netto dei giroconti. Serve a rispondere a "quanto ci
  // mette ciascuno" senza che i trasferimenti falsino il conto.
  const contributi = strutture
    .map(s => ({ id: s.id, nome: s.nome, valore: contributoContanti(s.transazioni) }))
    .filter(c => c.valore !== 0);
  const contributoMax = Math.max(...contributi.map(c => Math.abs(c.valore)), 1);

  let cumulativo = 0;
  const cumulativoData = MONTHS_SHORT
    .map((name, i) => {
      const idx = i + 1;
      const delta = Math.round((deltaPerMese[idx] || 0) * 100) / 100;
      cumulativo += delta;
      return { name, idx, delta, cumulativo: Math.round(cumulativo * 100) / 100 };
    })
    .filter(d => d.idx <= fine);

  const deltaData = MONTHS_SHORT
    .map((name, i) => ({
      name,
      idx: i + 1,
      delta: Math.round((deltaPerMese[i + 1] || 0) * 100) / 100,
    }))
    .filter(d => d.idx <= fine);

  return (
    <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
      <h2 className="text-white font-semibold mb-4">Disponibilità in Cassa</h2>

      {/* Cards saldo attuale */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="bg-slate-700 rounded-lg p-3">
          <p className="text-xs text-slate-400 mb-1">Banca / Conto</p>
          <p className="text-lg font-bold text-blue-400">{euro(totalBanca)}</p>
        </div>
        <div className="bg-slate-700 rounded-lg p-3">
          <p className="text-xs text-slate-400 mb-1">Contanti</p>
          <p className="text-lg font-bold text-amber-400">{euro(totalCash)}</p>
        </div>
        <div className="bg-slate-700 rounded-lg p-3">
          <p className="text-xs text-slate-400 mb-1">Cassaforte</p>
          <p className="text-lg font-bold text-purple-400">{euro(totalCassaforte)}</p>
        </div>
        {totalPostepay !== 0 ? (
          <div className="bg-slate-700 rounded-lg p-3">
            <p className="text-xs text-slate-400 mb-1">Postepay</p>
            <p className="text-lg font-bold text-slate-300">{euro(totalPostepay)}</p>
          </div>
        ) : (
          <div className="bg-emerald-900 border border-emerald-700 rounded-lg p-3 lg:col-span-1">
            <p className="text-xs text-emerald-300 mb-1">Totale disponibile</p>
            <p className="text-lg font-bold text-emerald-400">{euro(totale)}</p>
          </div>
        )}
        {totalPostepay !== 0 && (
          <div className="bg-emerald-900 border border-emerald-700 rounded-lg p-3 col-span-2 lg:col-span-4">
            <p className="text-xs text-emerald-300 mb-1">Totale disponibile</p>
            <p className="text-2xl font-bold text-emerald-400">{euro(totale)}</p>
          </div>
        )}
      </div>

      {/* Breakdown per struttura (solo se "tutti") */}
      {selected === 'tutti' && strutture.length > 1 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-5">
          {strutture.map(s => {
            const tot = s.saldo.banca + s.saldo.cash + s.saldo.cassaforte + s.saldo.postepay;
            return (
              <div key={s.id} className="bg-slate-700/50 rounded-lg p-3 border border-slate-600">
                <p className="text-xs text-slate-400 font-semibold mb-2">{s.nome}</p>
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Banca / Conto</span>
                  <span className="text-blue-400">{euro(s.saldo.banca)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-300 mt-1">
                  <span>Contanti</span>
                  <span className="text-amber-400">{euro(s.saldo.cash)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-300 mt-1">
                  <span>Cassaforte</span>
                  <span className="text-purple-400">{euro(s.saldo.cassaforte)}</span>
                </div>
                {s.saldo.postepay !== 0 && (
                  <div className="flex justify-between text-xs text-slate-300 mt-1">
                    <span>Postepay</span>
                    <span className="text-slate-300">{euro(s.saldo.postepay)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs mt-2 pt-1 border-t border-slate-600">
                  <span className="text-slate-400">Totale</span>
                  <span className={`font-semibold ${tot >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {euro(tot)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cassa contanti comune: chi ci mette cosa */}
      {selected === 'tutti' && contributi.length > 1 && (
        <div className="bg-slate-700/30 rounded-lg p-3 border border-slate-600 mb-5">
          <div className="flex justify-between items-baseline mb-1">
            <p className="text-xs text-slate-400 font-semibold">Cassa contanti comune</p>
            <p className="text-sm font-bold text-amber-400">{euro(totalCash)}</p>
          </div>
          <p className="text-[11px] text-slate-500 mb-3">
            Contributo di ogni struttura: incassi meno spese in contanti, esclusi i giroconti
          </p>
          <div className="space-y-2">
            {contributi.map(c => (
              <div key={c.id}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300">{c.nome}</span>
                  <span className={c.valore >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                    {c.valore >= 0 ? '+' : ''}{euro(c.valore)}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                  <div
                    className={`h-full rounded ${c.valore >= 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
                    style={{ width: `${(Math.abs(c.valore) / contributoMax) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grafico crescita cumulativa */}
      {cumulativoData.length > 0 && (
        <>
          <p className="text-xs text-slate-400 mb-2">
            Crescita cumulativa {labelPeriodo(mode)} — disponibile netto accumulato mese per mese (entrate − uscite)
          </p>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={cumulativoData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
              <defs>
                <linearGradient id="gradCum" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => `€${(v / 1000).toFixed(0)}k`} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<TooltipCumulativo />} />
              <ReferenceLine y={0} stroke="#475569" />
              <Area
                type="monotone"
                dataKey="cumulativo"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#gradCum)"
                dot={{ fill: '#10b981', r: 3 }}
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </>
      )}

      {/* Grafico delta mensile */}
      {deltaData.length > 0 && (
        <>
          <p className="text-xs text-slate-400 mt-4 mb-2">
            Flusso netto per mese (entrate − uscite)
          </p>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={deltaData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={v => `€${(v / 1000).toFixed(0)}k`} tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<TooltipDelta />} />
              <ReferenceLine y={0} stroke="#475569" />
              <Bar dataKey="delta" radius={[3, 3, 0, 0]}>
                {deltaData.map((d, i) => (
                  <Cell key={i} fill={d.delta >= 0 ? '#3b82f6' : '#ef4444'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </>
      )}
    </div>
  );
}
