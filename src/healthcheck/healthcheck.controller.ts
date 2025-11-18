import { Controller, Get } from '@nestjs/common';
import { User } from '../../db/models/User';

@Controller('api/v1/healthcheck')
export class HealthcheckController {
  @Get()
  async ping() {
    if (!User.sequelize) throw new Error('Database not initialized');
    await User.sequelize.authenticate();
    return {
      ok: true,
      database: true,
    };
  }
}
