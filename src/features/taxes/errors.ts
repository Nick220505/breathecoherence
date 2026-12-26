export class TaxAddressNotFoundError extends Error {
  constructor() {
    super('The address was not found, so its sales tax is unknown');
    this.name = 'TaxAddressNotFoundError';
  }
}

export class TaxCalculationFailedError extends Error {
  constructor() {
    super('Failed to calculate the sales tax');
    this.name = 'TaxCalculationFailedError';
  }
}
