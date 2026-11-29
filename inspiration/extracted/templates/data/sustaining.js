
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
publicModels: [
{ where: 'Norway', name: 'Production subsidy for news media', text: 'The state supports news outlets through a production subsidy awarded on objective criteria by the Norwegian Media Authority, at arm’s length from government, with weight given to smaller and local titles.', url: 'https://www.medietilsynet.no/', linkText: 'Norwegian Media Authority' },
{ where: 'United States · New Jersey', name: 'New Jersey Civic Information Consortium', text: 'A state-funded nonprofit that makes grants to strengthen local news and civic information across New Jersey, and now also hosts the state’s Press Forward chapter.', url: 'https://njcivicinfo.org/', linkText: 'NJ Civic Information Consortium' },
{ where: 'United Kingdom', name: 'Local Democracy Reporting Service', text: 'The BBC funds reporters who are employed by regional and local news publishers to cover councils and other public bodies, with their stories shared across partner outlets.', url: 'https://www.bbc.co.uk/lnp', linkText: 'BBC Local News Partnerships' }
],
platformModels: [
{ where: 'Canada', name: 'Online News Act and the Canadian Journalism Collective', text: 'Google pays C$100 million a year, indexed to inflation, in return for an exemption from the Online News Act. An independent nonprofit collective distributes it to more than 400 eligible news organisations, largely according to the journalists they employ.', url: 'https://crtc.gc.ca/eng/publications/reports/ona26.htm', linkText: 'CRTC report on the Act' },
{ where: 'Australia', name: 'News Bargaining Incentive', text: 'Passed in August 2026, it requires the largest digital platforms to strike commercial deals with Australian news publishers or pay a charge of 2.5 per cent of their Australian advertising revenue. It closes a gap in the earlier News Media Bargaining Code, which platforms could avoid by dropping news.', url: 'https://www.adnews.com.au/news/news-bargaining-incentive-passes-parliament', linkText: 'Report on the new law' },
{ where: 'Indonesia', name: 'Publisher Rights Regulation', text: 'A 2024 presidential regulation requires digital platforms to cooperate with and compensate news publishers. Its future is uncertain following a trade agreement with the United States, and a new copyright bill could put payments on a statutory footing.', url: 'https://asiaiplaw.com/section/cover-story/indonesia-seeks-to-rewrite-the-rules-on-journalism-and-copyright', linkText: 'Analysis of the proposals' }
],
philanthropyModels: [
{ where: 'United States', name: 'Press Forward', text: 'A national coalition of foundations that has pledged more than $500 million to local news, with dozens of local chapters. A 2027 matching challenge will triple reader donations to newsrooms in 12 communities.', url: 'https://www.pressforward.news/', linkText: 'Press Forward' },
{ where: 'Global', name: 'International Fund for Public Interest Media', text: 'A multilateral fund backed by governments and philanthropies that supports independent media in low- and middle-income countries. It has funded more than 140 organisations in 34 countries, and in 2025 Ghana became its first African government donor.', url: 'https://ifpim.org/', linkText: 'International Fund' },
{ where: 'Europe', name: 'Civitates', text: 'A pooled fund of European philanthropic foundations supporting independent public interest journalism and a healthy democratic public sphere in Europe.', url: 'https://civitates-eu.org/', linkText: 'Civitates' },
{ where: 'Europe', name: 'Journalismfund Europe', text: 'A nonprofit that awards grants to independent journalists for investigative and cross-border reporting projects.', url: 'https://www.journalismfund.eu/', linkText: 'Journalismfund Europe' }
],
readerModels: [
{ where: 'Germany', name: 'CORRECTIV', text: 'Germany’s first donation-funded investigative newsroom, supported roughly equally by readers and foundations, and transparent about every donation over €1,000.', url: 'https://correctiv.org/en/', linkText: 'CORRECTIV' },
{ where: 'South Africa', name: 'Daily Maverick', text: 'Its voluntary Maverick Insider membership keeps all journalism free to read while some 30,000 paying members support it, one of the most successful reader revenue models in the world.', url: 'https://www.dailymaverick.co.za/', linkText: 'Daily Maverick' },
{ where: 'Philippines', name: 'Rappler', text: 'The independent newsroom co-founded by Nobel Peace Prize laureate Maria Ressa, controlled by its journalists. Its Rappler+ membership grew from loyal readers who stood by it under political attack, and sits alongside events, branded content, data services and grants in a deliberately diverse revenue mix.', url: 'https://www.rappler.com/plus', linkText: 'Rappler+' },
{ where: 'Switzerland', name: 'Republik', text: 'An ad-free digital magazine owned by a cooperative of its readers, funded entirely by memberships.', url: 'https://www.republik.ch/', linkText: 'Republik' },
{ where: 'United Kingdom', name: 'The Guardian’s reader support', text: 'The Guardian keeps its journalism free to read and asks readers to contribute voluntarily, now one of its largest sources of revenue.', url: 'https://support.theguardian.com/', linkText: 'Guardian supporters' }
],
investModels: [
{ where: 'Global', name: 'Media Development Investment Fund', text: 'A nonprofit investment fund that provides loans, equity and advice to independent media in countries where press freedom is under threat. Over 30 years it has provided more than $345 million in financing, and its programmes include support for media start-ups in southern Africa.', url: 'https://www.mdif.org/', linkText: 'MDIF' },
{ where: 'Latin America', name: 'SembraMedia', text: 'A nonprofit that maps, researches and supports independent digital media across Latin America, helping outlets diversify their revenue, including through the Velocidad accelerator created with ICFJ and Luminate.', url: 'https://sembramedia.org/en/who-we-are/', linkText: 'SembraMedia' }
],
ownershipModels: [
{ where: 'United Kingdom', name: 'The Scott Trust', text: 'Owner of the Guardian, set up to secure its financial and editorial independence in perpetuity, with profits reinvested in journalism.', url: 'https://www.theguardian.com/the-scott-trust', linkText: 'The Scott Trust' },
{ where: 'Norway', name: 'Tinius Trust', text: 'A foundation that is the controlling shareholder of Schibsted Media, owner of leading Nordic titles, with a mandate to safeguard their editorial independence.', url: 'https://tinius.com/', linkText: 'Tinius Trust' },
{ where: 'United States', name: 'The Lenfest Institute for Journalism', text: 'A nonprofit that owns The Philadelphia Inquirer and supports local news more widely, combining a commercial newspaper with philanthropic ownership.', url: 'https://www.lenfestinstitute.org/', linkText: 'Lenfest Institute' }
]
};
}
}
