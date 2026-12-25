import { Injectable } from '@nestjs/common';
import type { ChartLink, FoundChartList, LinkFoundChart } from '@shifa/contracts';
import type { PatientPrincipal } from '../../access/index.ts';
import { later } from './later.ts';

@Injectable()
export class FoundCharts {
  readonly list: (patient: PatientPrincipal) => Promise<FoundChartList> = later;
  readonly link: (
    patient: PatientPrincipal,
    id: string,
    body: LinkFoundChart,
    requestId: string,
  ) => Promise<ChartLink> = later;
}
