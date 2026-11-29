
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
facts: [
{ label: 'Outlet', value: 'Tampa Bay Times' },
{ label: 'Country', value: 'United States (Tampa, Florida)' },
{ label: 'Published', value: 'March 2021, with follow-ups through December 2021' },
{ label: 'Type of outlet', value: 'Regional daily newspaper, owned by a nonprofit' },
{ label: 'Theme', value: 'Environment' },
{ label: 'Method', value: 'Public records, company air and blood-lead data, worker testimony' },
{ label: 'Impact type', value: 'Federal enforcement · Safety reforms' }
]

};
}
}
