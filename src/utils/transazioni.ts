import { Transazione } from '../types';

// Un movimento interno sposta denaro, non lo crea: un giroconto fra strutture
// compare due volte, come uscita su un foglio e come entrata sull'altro.
// Va escluso da ENTRAMBI i lati, altrimenti la vista "Tutti" conta due volte
// lo stesso euro.
//
// Dal 2027 la regola certa e' la categoria CASSA COMUNE, concordata con Luca.
// Le parole qui sotto restano come rete di sicurezza per lo storico 2026, dove
// la stessa operazione e' scritta in modi diversi: "trasferimento fondi
// atelier" su Policlinico ma "versamento da poli" su Atelier.
const PAROLE_INTERNE = [
  'trasferiment',        // "trasferimento fondi atelier", "trasferimento f da poli e ganz"
  'trasf ',              // "trasf da poli e ganz"
  'versamento da',       // "versamento da ganz", "versamento da poli"
  'versamento c/c',      // "VERSAMENTO C/C FINECO" -> conto investimento
  'conto fineco',        // l'altro lato dello stesso versamento
  'versamento ivan',     // coppia con "prelievo ivan": contanti <-> banca su Ganzirri
  'prelievo',            // l'altro lato
  'aggiustamento cassa', // riallineamenti fra conto e contanti
];

// Deliberatamente NON si filtra su "versamento" da solo: prenderebbe anche
// incassi legittimi. Allo stesso modo "incasso da vendita poli" (la rata di
// Taormina) deve restare contato, perche' e' ricavo vero e non un giroconto.
export const isMovimentoInterno = (t: Transazione) =>
  t.categoria.toUpperCase().includes('CASSA COMUNE') ||
  PAROLE_INTERNE.some(p => t.descrizione.toLowerCase().includes(p));

export const isContante = (t: Transazione) => {
  const p = t.pagato.toUpperCase().trim();
  return p === 'CASH' || p === 'CONTANTI';
};

// Quanto una struttura immette davvero nella cassa comune: incassi in contanti
// meno spese in contanti, al netto dei giroconti. Non dipende da come il
// denaro viene poi spostato fra i cofanetti, quindi resta leggibile sia con il
// metodo vecchio sia con quello nuovo.
export const contributoContanti = (transazioni: Transazione[]) =>
  transazioni
    .filter(t => isContante(t) && !isMovimentoInterno(t))
    .reduce((s, t) => s + t.entrata - t.uscita, 0);
