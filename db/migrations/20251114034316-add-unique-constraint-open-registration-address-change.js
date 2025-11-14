'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addIndex('tickets', ['companyId'], {
      unique: true,
      where: {
        status: 'open',
        type: 'registrationAddressChange'
      },
      name: 'idx_unique_open_registration_address_change'
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeIndex('tickets', 'idx_unique_open_registration_address_change');
  }
};
