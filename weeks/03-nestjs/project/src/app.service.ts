// This is where actual work goes.
// Injectable is decorator from @nestjs/common that tells the Nest IoC container
// a class can be managed and injected as a dependecy into other classes(like controllers or other services).

import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello India!';
  }
}
