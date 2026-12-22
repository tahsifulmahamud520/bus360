import { Controller, Get } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { PrismaService } from "../../common/prisma/prisma.service";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("live")
  live() {
    return {
      status: "ok",
      service: "bus360-api",
      timestampUtc: new Date().toISOString(),
    };
  }

  @Get("ready")
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: "ready", database: "up", timestampUtc: new Date().toISOString() };
    } catch {
      return { status: "degraded", database: "unreachable", timestampUtc: new Date().toISOString() };
    }
  }
}
