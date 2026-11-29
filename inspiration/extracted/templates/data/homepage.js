
class Component extends DCLogic {
renderVals() {
return {
accent: this.props.accent ?? '#B23A1E',
themes: [{ name: 'Defending democracy' }, { name: 'Accountability' }, { name: 'Local democracy' }, { name: 'Public health' }, { name: 'Environment' }, { name: 'Corruption' }, { name: 'Human rights' }],
funders: [{}, {}, {}, {}, {}]
};
}
}
