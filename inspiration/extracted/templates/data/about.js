
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
objects: [
{ n: '01', title: 'Document impact', text: 'Record and verify the civic impact of independent public interest journalism around the world.' },
{ n: '02', title: 'Make the evidence public', text: 'Make that record freely available to citizens, policymakers, funders and the news industry.' },
{ n: '03', title: 'Show what is at stake', text: 'Raise awareness of the crisis facing independent journalism and what its loss would mean for democracy.' },
{ n: '04', title: 'Promote sustainable financing', text: 'Share new public, private and philanthropic models for funding independent journalism, particularly local and regional, through convening and dissemination.' }
],
board: [
{ name: 'Stephen Dunbar-Johnson', role: 'Founder and Director', bio: 'A senior international media executive with more than four decades in the industry. He was President, International at The New York Times from 2013 to 2026, and earlier Publisher of the International Herald Tribune, having begun his career at the Financial Times in 1984. He is a Non-Executive Director of Nations Media Group.' },
{ name: 'Martin Gottlieb', role: 'Director', bio: 'A former editor at The New York Times and former Editor-in-Chief of The Record in Bergen County, New Jersey. Based in the United States.' },
{ name: 'Stig Ørskov', role: 'Director', bio: 'President of WAN-IFRA, the World Association of News Publishers, and former CEO of Politiken. Based in Denmark.' }
]

};
}
}
