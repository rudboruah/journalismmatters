
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
facts: [
{ label: 'Outlet', value: 'CORRECTIV (Essen and Berlin)' },
{ label: 'Country', value: 'Germany' },
{ label: 'Published', value: '10 January 2024 (English edition 15 January)' },
{ label: 'Type of outlet', value: 'Nonprofit, donation-funded investigative newsroom' },
{ label: 'Theme', value: 'Defending democracy' },
{ label: 'Method', value: 'Undercover reporting, leaked documents, source corroboration' },
{ label: 'Impact type', value: 'Mass civic mobilisation · Political accountability' }
]
};
}
}
