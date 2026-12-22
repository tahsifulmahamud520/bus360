import { Module } from "@nestjs/common";
import { PrismaModule } from "./common/prisma/prisma.module";
import { HealthModule } from "./modules/health/health.module";
import { QrCryptoService } from "./modules/tickets-qr/qr-crypto.service";
import { SslCommerzAdapter } from "./modules/payments/sslcommerz.adapter";
import { SeatLockService } from "./modules/inventory-locks/seat-lock.service";
import { FleetLayoutsService } from "./modules/fleet-layouts/fleet-layouts.service";
import { FleetLayoutsController } from "./modules/fleet-layouts/fleet-layouts.controller";

@Module({
  imports: [PrismaModule, HealthModule],
  controllers: [FleetLayoutsController],
  providers: [QrCryptoService, SslCommerzAdapter, SeatLockService, FleetLayoutsService],
  exports: [QrCryptoService, SslCommerzAdapter, SeatLockService],
})
export class AppModule {}
