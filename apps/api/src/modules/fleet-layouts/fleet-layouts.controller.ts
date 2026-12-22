import { Body, Controller, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { FleetLayoutsService } from "./fleet-layouts.service";

@ApiTags("fleet-layouts")
@Controller("fleet/layouts")
export class FleetLayoutsController {
  constructor(private readonly fleetLayoutsService: FleetLayoutsService) {}

  @Post("validate")
  @ApiOperation({ summary: "Validate an operator-supplied SeatLayoutTemplate JSON" })
  validate(@Body() body: unknown) {
    return this.fleetLayoutsService.validateTemplateInput(body);
  }
}
