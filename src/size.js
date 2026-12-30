// Fund sizes, kept by hand from papers that state the size of the GIFT City fund itself. Key: the fund name in the sheet.
// Many papers print the size of the bigger fund underneath instead. Those figures must not go here.
// usd: US dollars, millions. on: the date of the figure. read: the day we read it, only where the page prints no date.
// src: [what it is, address]. bench: the index of this one fund, only where a page covers several funds.
const PP = 'https://gift.ppfas.com/product/outbound/', BD = 'https://www.bandhanamcgift.com/assets/pages/funds/';
module.exports = {
  'Parag Parikh IFSC S&P 500 Fund of Fund': { usd: 4.39, on: '2026-03-30', src: ['PPFAS factsheet, March 2026', PP + 'parag_parikh_ifsc_s&p_500_fof/pdf/Parag_Parikh_IFSC_S&P_500-direct-factsheet.pdf'] },
  'Parag Parikh IFSC Nasdaq 100 Fund of Fund': { usd: 4.82, on: '2026-03-30', src: ['PPFAS factsheet, March 2026', PP + 'parag_parikh_ifsc_nasdaq_100_fof/pdf/Parag_Parikh_IFSC_Nasdaq_100-direct-factsheet.pdf'] },
  'DSP Global Equity Fund': { usd: 67.24, read: '2026-12-30', src: ['DSP fund page', 'https://giftcity.dspim.com/global-investing/dgeq/dsp-global-equity-fund'] },
  'Marcellus Global Equities Fund': { usd: 7.19, on: '2026-11-30', src: ['Marcellus factsheet, November 2026', 'https://gift.marcellus.in/wp-content/uploads/sites/2/2026/11/mgef-factsheet-2026-12.pdf'] },
  'Sundaram India Mid Cap - GIFT': { usd: 24.63, on: '2026-11-30', src: ['Sundaram factsheet, November 2026', 'https://giftcity.sundarammutual.com/Documents/Factsheet/India_Midcap/India_Midcap_Gift_City_Fund_FactSheet_Direct_Nov_2026.pdf'] },
  'Tata India Dynamic Equity Fund (IFSC)': { usd: 7.2, on: '2026-09-30', src: ['Tata factsheet, September 2026', 'https://www.tatamutualfund.com/system/files/2026-10/Tata%20India%20Dynamic%20Equity%20Fund%20Factsheet%20-%20A%20-%20Oct%2726.pdf'] },
  'Bandhan India Large and Mid-cap Fund (IFSC)': { usd: 10.63, on: '2026-10-31', bench: 'Nifty LargeMidcap 250', src: ['Bandhan factsheet, large and mid cap, October 2026', BD + 'large-mid-cap-factsheet-oct-2026.pdf'] },
  'Bandhan India Small Cap Fund (IFSC)': { usd: 9.05, on: '2026-10-31', bench: 'BSE 250 SmallCap', src: ['Bandhan factsheet, small cap, October 2026', BD + 'small-cap-factsheet-oct-2026.pdf'] },
  'ICICI Prudential Smart Navigator Fund (IFSC)': { usd: 10.5, on: '2026-09-30', dist: true, src: ['Federal Bank, product deck, October 2026', 'https://www.federal.bank.in/documents/d/guest/gift-city-product-deck-october'] }
};
