import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Enable global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Enable CORS for frontend integration
  app.enableCors();

  // Swagger Configuration
  const config = new DocumentBuilder()
    .setTitle('Fintech Monitoring API')
    .setDescription(
      'API for monitoring fintech transactions, detecting failures, and tracking performance metrics. ' +
      'Supports multi-organization management with role-based access control.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth', // This name here is important for matching up with @ApiBearerAuth() in your controller!
    )
    .addApiKey(
      {
        type: 'apiKey',
        name: 'x-api-key',
        in: 'header',
        description: 'API Key for transaction logging endpoints',
      },
      'api-key', // This name here is important for matching up with @ApiKeyAuth() in your controller!
    )
    .addTag('auth', 'Authentication endpoints')
    .addTag('projects', 'Project management and API key generation')
    .addTag('logs', 'Transaction logging endpoints')
    .addTag('team', 'Team member management')
    .addTag('api-health', 'API health check monitoring (ping provider endpoints)')
    .addTag('metrics', 'Transaction metrics and analytics')
    .addTag('sdk', '@signaliq/sdk telemetry ingest')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`🚀 Server is running on port ${port}`);
  console.log(`📚 Swagger documentation available at http://localhost:${port}/api`);
}
bootstrap();
