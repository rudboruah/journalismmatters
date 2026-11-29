
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
usStats: [
{ figure: '3,500', text: 'Newspapers closed since 2005, almost 40% of the total, and still at a rate of more than two a week.', source: 'Medill State of Local News Report, 2025', url: 'https://localnewsinitiative.northwestern.edu/projects/state-of-local-news/2025/' },
{ figure: '270,000', text: 'Newspaper jobs lost since 2005: employment fell from about 365,000 to about 92,000.', source: 'Medill State of Local News Report, 2025', url: 'https://www.poynter.org/business-work/2025/medill-report-local-news-closures-independent-papers-news-deserts/' },
{ figure: '57%', text: 'Fall in newspaper newsroom jobs (reporters, editors, photographers) between 2008 and 2020, from about 71,000 to 31,000.', source: 'Pew Research Center, from Bureau of Labor Statistics data', url: 'https://www.pewresearch.org/short-reads/2021/07/13/u-s-newsroom-employment-has-fallen-26-since-2008/' },
{ figure: '50 million', text: 'Americans with limited or no access to local news. 213 counties have no local news source at all.', source: 'Medill State of Local News Report, 2025', url: 'https://www.medill.northwestern.edu/news/2025/news-deserts-hit-new-high-and-50-million-have-limited-access-to-local-news-study-finds.html' }
],
euStats: [
{ figure: '293', text: 'UK local newspapers closed since 2005.', source: 'Press Gazette, 2024', url: 'https://pressgazette.co.uk/publishers/regional-newspapers/local-newspaper-closures-uk-2022-to-2024/' },
{ figure: '2 in 3', text: 'Journalist jobs gone at the UK\u2019s three largest local publishers: about 3,000 today, against 9,000 in 2007.', source: 'Press Gazette', url: 'https://pressgazette.co.uk/publishers/regional-newspapers/local-newspaper-closures-uk-2022-to-2024/' },
{ figure: '17%', text: 'Fall in the number of journalists employed by German local newspapers between 2010 and 2020.', source: 'Centre for Media Pluralism and Media Freedom, EUI, 2024', url: 'https://cmpf.eui.eu/local-media-for-democracy-country-focus-germany/' }
],
roles: [
{ title: 'Bears witness', text: 'Reporters go where others cannot and put on the record what the powerful would rather keep unseen.' },
{ title: 'Holds power to account', text: 'Investigations expose wrongdoing and lead to resignations, inquiries and reform.' },
{ title: 'Informs citizens', text: 'Verified facts give people what they need to vote, debate and decide.' },
{ title: 'Connects communities', text: 'Local reporting gives communities a shared account of their own lives and institutions.' }
]

};
}
}
