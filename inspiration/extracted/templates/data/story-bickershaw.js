
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
facts: [
{ label: 'Outlet', value: 'Manchester Evening News' },
{ label: 'Country', value: 'United Kingdom (Bickershaw, Wigan)' },
{ label: 'Published', value: '[Date of the original investigation]' },
{ label: 'Type of outlet', value: 'Regional daily news publisher' },
{ label: 'Theme', value: 'Environment' },
{ label: 'Method', value: '[On-the-ground reporting, resident testimony: to confirm]' },
{ label: 'Impact type', value: 'Criminal investigation · Government-funded clean-up' }
]

};
}
}
