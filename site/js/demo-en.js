// English texts of the demo visit (visit.js), loaded only with it. The words the visit names on the page ("every
// hour", "Table", the six sections) are as en.js shows them.
import { addTexts } from './i18n.js';

export const DEMO_EN = {
  /* ---------- the stops ---------- */
  'Uma feira com lotação máxima': 'A fair with a maximum capacity',
  'A Feira de Primavera ocupa o Pavilhão 2 e não pode ter mais de 2 000 pessoas lá dentro. A organização quer saber, a cada momento, quantas estão no recinto, sem ninguém a contar à porta. As três portas já têm contadores Eco-Counter, e este painel lê-os através da API Eco-Visio. A feira e os números são fictícios.':
    'The Spring Fair fills Hall 2 and cannot have more than 2,000 people inside. The organisers want to know, at every moment, how many are in, without anyone counting at the door. The three gates already have Eco-Counter counters, and this dashboard reads them through the Eco-Visio API. The fair and the numbers are fictional.',
  'Quantas estão lá dentro': 'How many are inside',
  'Entradas menos saídas desde a abertura, comparadas com a lotação. As duas marcas no medidor são os limiares de alerta, 70% e 90%.':
    'Entries minus exits since the opening, against the capacity. The two marks on the meter are the alert thresholds, 70% and 90%.',
  'O relógio e o atraso': 'The clock and the delay',
  'O relógio corre a ×60, um minuto por segundo, para mostrar o dia inteiro em poucos minutos. Os contadores não enviam ao segundo: juntam as passagens e enviam de tempos a tempos. No fim da visita, muda o envio para "a cada hora" e vê o painel ficar para trás. É o atraso que decide se isto serve.':
    'The clock runs at ×60, one minute per second, to show the whole day in a few minutes. The counters do not send by the second: they gather the passages and send now and then. At the end of the tour, set the sends to "every hour" and watch the dashboard fall behind. The delay is what decides whether this works.',
  'Seis secções': 'Six sections',
  'Agora, Ao longo do dia, Portas, Como chegam, Passagens e Como funciona. O menu fica sempre à mão.':
    'Now, Through the day, Gates, How they arrive, Passages and How it works. The menu is always at hand.',
  'O dia e a faixa amarela': 'The day and the yellow band',
  'A lotação de 15 em 15 minutos desde a abertura. A faixa amarela é o tempo à espera dos próximos dados. O botão Tabela mostra os mesmos números em linhas.':
    'The occupancy every 15 minutes since the opening. The yellow band is the time spent waiting for the next data. The Table button shows the same numbers in rows.',
  'Lotação a 70% e a 90%, porta parada e estacionamento de bicicletas quase cheio. O servidor calcula-os a cada minuto, e ninguém precisa de estar a olhar para o gráfico.':
    'Occupancy at 70% and at 90%, a gate gone quiet and bicycle parking almost full. The server works them out every minute, so nobody needs to keep watching the chart.',
  'Uma porta parada salta à vista': 'A quiet gate stands out',
  'A Porta Sul não envia dados desde as 16:09. A planta e a tabela mostram a hora do último dado de cada contador. Quando a porta volta, chega tudo o que ficou para trás.':
    'South gate has sent no data since 16:09. The plan and the table show the time of the last data from each counter. When the gate comes back, everything it held back arrives.',
  'A pé ou de bicicleta': 'On foot or by bicycle',
  'Os contadores separam peões de bicicletas sem trabalho adicional. O estacionamento estima as bicicletas que ainda estão no recinto.':
    'The counters tell pedestrians from bicycles with no extra work. The parking card estimates the bicycles still inside.',
  'Passagem a passagem': 'Passage by passage',
  'Os contadores mais completos dão a hora ao segundo, o sentido e a velocidade das bicicletas. Ao lado vê-se quando chegou cada envio.':
    'The fuller counters give the time to the second, the direction and the speed of bicycles. Alongside, you can see when each send arrived.',
  'O que dá e o que não dá': 'What it can and cannot do',
  'O que já se faz com pouco esforço, as condições e o próximo passo: um teste de um dia com contadores reais. Agora é contigo: mexe em tudo, aqui não estragas nada.':
    'What is possible now with little effort, the conditions and the next step: a one-day test with real counters. Over to you now: try everything, you cannot break anything here.',

  /* ---------- the strip and the demo bar ---------- */
  '{0} de {1}': '{0} of {1}',
  'Explorar': 'Explore',
  'Seguinte': 'Next',
  'Anterior': 'Back',
  'Saltar': 'Skip',
  'Gostavas de experimentar?': 'Would you like to try it?',
  'Rever a visita': 'Repeat the tour',
  'Demonstração': 'Demo',
  'Queres usar isto no teu evento?': 'Would you like to use this at your event?',
};

addTexts('en', DEMO_EN);
