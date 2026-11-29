
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
filters: [{ name: 'All' }, { name: 'Defending democracy' }, { name: 'Accountability' }, { name: 'Local democracy' }, { name: 'Public health' }, { name: 'Environment' }, { name: 'Corruption' }, { name: 'Human rights' }],
videos: [
{ theme: 'Environment', title: '[Bickershaw: the village under 25,000 tonnes of waste]', meta: '[Manchester Evening News · UK]', length: '[4:10]' },
{ theme: 'Defending democracy', title: '[Video title]', meta: '[Outlet · Country]', length: '[3:00]' },
{ theme: 'Accountability', title: '[Video title]', meta: '[Outlet · Country]', length: '[5:20]' },
{ theme: 'Local democracy', title: '[Video title]', meta: '[Outlet · Country]', length: '[2:45]' },
{ theme: 'Public health', title: '[Video title]', meta: '[Outlet · Country]', length: '[6:05]' },
{ theme: 'Human rights', title: '[Video title]', meta: '[Outlet · Country]', length: '[3:30]' }
]

};
}
}
