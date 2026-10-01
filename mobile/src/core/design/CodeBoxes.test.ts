import { codeSlots } from './CodeBoxes';

describe('codeSlots', () => {
  it('pads a partly typed code with blanks', () => {
    expect(codeSlots('42', 6)).toEqual(['4', '2', '', '', '', '']);
  });

  it('shows a full code and drops anything past the length', () => {
    expect(codeSlots('4242421', 6)).toEqual(['4', '2', '4', '2', '4', '2']);
  });
});
