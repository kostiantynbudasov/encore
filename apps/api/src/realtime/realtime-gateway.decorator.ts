import { applyDecorators, UseFilters, UsePipes } from '@nestjs/common';
import { WebSocketGateway } from '@nestjs/websockets';
import { createValidationPipe } from '../common/validation.js';
import { WsExceptionFilter } from './ws-exception.filter.js';

/**
 * A gateway on the shared Socket.IO server, with payload validation (NFR-SEC-01)
 * and the socket error format (FR-ERR-01). Gateways stay thin: validate, delegate, broadcast.
 */
export const RealtimeGateway = (): ClassDecorator =>
  applyDecorators(
    WebSocketGateway(),
    UsePipes(createValidationPipe()),
    UseFilters(new WsExceptionFilter()),
  );
