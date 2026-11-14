import { describe, expect, it } from 'vitest';
import {
  checkAadhaarFormat, checkAccountNumber, checkCinFormat, checkGstinFormat, checkGstinMatchesPan, checkIfscFormat,
  checkLlpinFormat, checkPanFitsEntity, checkPanFormat, checkUdyamFormat,
} from './validators.ts';
import { nameMatch } from './nameMatch.ts';

describe('PAN', () => {
  it('accepts 5 letters, 4 digits, 1 letter', () => {
    expect(checkPanFormat('DEMPC0101A').ok).toBe(true);
    expect(checkPanFormat(' dempc0101a ').ok).toBe(true);
  });
  it('rejects other shapes', () => {
    expect(checkPanFormat('DEMPC101A').ok).toBe(false);
    expect(checkPanFormat('1234567890').ok).toBe(false);
    expect(checkPanFormat('').ok).toBe(false);
  });
  it('checks the 4th letter against the entity type', () => {
    expect(checkPanFitsEntity('DEMPC0101A', 'individual').ok).toBe(true);
    expect(checkPanFitsEntity('DEMPC0101A', 'proprietor').ok).toBe(true);
    expect(checkPanFitsEntity('DEMCC0102B', 'company').ok).toBe(true);
    expect(checkPanFitsEntity('DEMFJ0104E', 'llp').ok).toBe(true);
    expect(checkPanFitsEntity('DEMFH0105G', 'partnership').ok).toBe(true);
    expect(checkPanFitsEntity('DEMPW0115H', 'llp').ok).toBe(false);
    expect(checkPanFitsEntity('DEMCC0102B', 'individual').ok).toBe(false);
  });
});

describe('GSTIN', () => {
  it('must be 15 characters in the right pattern', () => {
    expect(checkGstinFormat('99DEMPC0101A1Z1').ok).toBe(true);
    expect(checkGstinFormat('99DEMPC0101A1Z').ok).toBe(false);
    expect(checkGstinFormat('XXDEMPC0101A1Z1').ok).toBe(false);
  });
  it('must contain the PAN in characters 3 to 12', () => {
    expect(checkGstinMatchesPan('99DEMPC0101A1Z1', 'DEMPC0101A').ok).toBe(true);
    expect(checkGstinMatchesPan('99DEMPC0101A1Z1', 'DEMPP0103D').ok).toBe(false);
  });
});

describe('other IDs', () => {
  it('CIN', () => {
    expect(checkCinFormat('U00000XX2021PTC000102').ok).toBe(true);
    expect(checkCinFormat('X00000XX2021PTC000102').ok).toBe(false);
    expect(checkCinFormat('U00000XX2021PTC00010').ok).toBe(false);
  });
  it('LLPIN', () => {
    expect(checkLlpinFormat('DEM-0104').ok).toBe(true);
    expect(checkLlpinFormat('DEM0104').ok).toBe(false);
  });
  it('Udyam', () => {
    expect(checkUdyamFormat('UDYAM-XX-00-0000112').ok).toBe(true);
    expect(checkUdyamFormat('UDYAM-XX-0-0000112').ok).toBe(false);
  });
  it('IFSC', () => {
    expect(checkIfscFormat('DEMO0000101').ok).toBe(true);
    expect(checkIfscFormat('DEMO1000101').ok).toBe(false);
  });
  it('Aadhaar must be 12 digits and start with 0000 in the demo', () => {
    expect(checkAadhaarFormat('0000 1111 0101').ok).toBe(true);
    expect(checkAadhaarFormat('00001111010').ok).toBe(false);
    expect(checkAadhaarFormat('123412341234').ok).toBe(false);
  });
  it('account number must be typed the same way twice', () => {
    expect(checkAccountNumber('000000010101', '000000010101').ok).toBe(true);
    expect(checkAccountNumber('000000010101', '000000010102').ok).toBe(false);
    expect(checkAccountNumber('12AB', '12AB').ok).toBe(false);
  });
});

describe('name match', () => {
  it('is 100 for the same name, ignoring case and short forms', () => {
    expect(nameMatch('Meera Chaiwala', 'MEERA CHAIWALA')).toBe(100);
    expect(nameMatch('Cloud Nine Cushions Private Limited', 'CLOUD NINE CUSHIONS PVT LTD')).toBe(100);
    expect(nameMatch('Hopscotch Toys & Co', 'HOPSCOTCH TOYS AND CO')).toBe(100);
  });
  it('is 0 for unrelated names', () => {
    expect(nameMatch('Tara Nimbupani', 'BUBBLY SODA TRADERS')).toBe(0);
  });
  it('gives part credit for initials', () => {
    const score = nameMatch('Tara Nimbupani', 'T NIMBUPANI');
    expect(score).toBeGreaterThan(60);
    expect(score).toBeLessThan(100);
  });
});
