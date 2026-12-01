
import { Injectable, LoggerService } from '@nestjs/common';

@Injectable()
export class CustomLogger implements LoggerService {
  private write(
    level: string,
    message: any,
    optionalParams: any[] = [],
  ) {
    const context =
      optionalParams.length > 0 &&
      typeof optionalParams[optionalParams.length - 1] === 'string'
        ? optionalParams[optionalParams.length - 1]
        : 'Application';

    const trace =
      level === 'error' && optionalParams.length > 1
        ? optionalParams[0]
        : undefined;

    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      context,
      message:
        typeof message === 'string'
          ? message
          : JSON.stringify(message),
      ...(trace ? { trace } : {}),
    };

    const output = JSON.stringify(logEntry);

    if (level === 'error') {
      console.error(output);
    } else if (level === 'warn') {
      console.warn(output);
    } else {
      console.log(output);
    }
  }

  log(message: any, ...optionalParams: any[]) {
    this.write('info', message, optionalParams);
  }

  error(message: any, ...optionalParams: any[]) {
    this.write('error', message, optionalParams);
  }

  warn(message: any, ...optionalParams: any[]) {
    this.write('warn', message, optionalParams);
  }

  debug(message: any, ...optionalParams: any[]) {
    this.write('debug', message, optionalParams);
  }

  verbose(message: any, ...optionalParams: any[]) {
    this.write('verbose', message, optionalParams);
  }

  fatal(message: any, ...optionalParams: any[]) {
    this.write('fatal', message, optionalParams);
  }
}
