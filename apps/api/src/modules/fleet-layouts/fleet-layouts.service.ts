import { BadRequestException, Injectable } from "@nestjs/common";
import { SeatLayoutTemplateSchema, type SeatLayoutTemplateDto } from "@bus360/contracts";
import { validateSeatLayoutTemplate } from "@bus360/seat-engine";

/**
 * Validates operator-provided bus seat layout templates before persistence.
 * Ensures zero assumed or malformed layouts enter the database or 3D engine.
 */
@Injectable()
export class FleetLayoutsService {
  validateTemplateInput(rawInput: unknown): {
    template: SeatLayoutTemplateDto;
    bookableSeatCount: number;
  } {
    const parsed = SeatLayoutTemplateSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        issues: parsed.error.flatten(),
      });
    }

    const validation = validateSeatLayoutTemplate(parsed.data);
    if (!validation.valid) {
      throw new BadRequestException({
        code: "VALIDATION_ERROR",
        errors: validation.errors,
      });
    }

    return {
      template: parsed.data,
      bookableSeatCount: validation.bookableSeatCount,
    };
  }
}
