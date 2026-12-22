import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { loadEnv } from "./common/config/env";

async function bootstrap() {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.enableCors({
    origin: env.CORS_ORIGINS.split(",").map((origin) => origin.trim()),
    credentials: true,
  });
  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle("BUS360 API")
    .setDescription("See Your Seat. Feel Your Journey. — Production Ticketing Platform API")
    .setVersion("0.1.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document);

  await app.listen(env.API_PORT);
  console.log(`BUS360 API listening on http://localhost:${env.API_PORT}/api/v1`);
  console.log(`OpenAPI docs available at http://localhost:${env.API_PORT}/api/docs`);
}

bootstrap().catch((err) => {
  console.error("Failed to bootstrap BUS360 API:", err);
  process.exit(1);
});
