// «ملفي الطبي», «معلوماتي الصحية» and «من فتح ملفي» (spec A-11b criteria 21 to 27, 41, 48 to 50, 54;
// slice A-11b-04). Every read of a file asks at this request whether it is open.
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type FileOpeningList,
  type PaperAnswered,
  type PaperDetail,
  type PaperList,
  type PersonHealth,
  patientHealth,
  patientHealthSave,
  patientHealthSharing,
  patientOpenings,
  patientPaper,
  patientPaperAnswer,
  patientPaperFile,
  patientPapers,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import { CurrentPatient, PatientOnly, type PatientPrincipal } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { ClientRequest, type RequestMeta } from '../../platform/request-meta.ts';
import { FileOpenings } from './file-openings.service.ts';
import { HealthAnswers } from './health-answers.service.ts';
import { Papers } from './papers.service.ts';

@Controller('patient/papers')
export class PapersController {
  constructor(@Inject(Papers) private readonly papers: Papers) {}

  @PatientOnly()
  @Contract(patientPapers)
  @Get()
  list(
    @CurrentPatient() patient: PatientPrincipal,
    @Query() query: RequestQuery<typeof patientPapers>,
  ): Promise<PaperList> {
    return this.papers.list(patient, query);
  }

  @PatientOnly()
  @Contract(patientPaper)
  @Get(':id')
  one(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientPaper>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PaperDetail> {
    return this.papers.one(patient, params.id, request.requestId);
  }

  @PatientOnly()
  @Contract(patientPaperAnswer)
  @HttpCode(200)
  @Post(':id/answers')
  answer(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientPaperAnswer>,
    @Body() body: RequestBody<typeof patientPaperAnswer>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PaperAnswered> {
    return this.papers.answer(patient, params.id, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientPaperFile)
  @Header('content-disposition', 'inline')
  @Header('content-security-policy', "default-src 'none'; frame-ancestors 'none'")
  @Header('cross-origin-resource-policy', 'same-origin')
  @Header('referrer-policy', 'no-referrer')
  @Header('x-content-type-options', 'nosniff')
  @Get(':id/file')
  async file(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientPaperFile>,
    @ClientRequest() request: RequestMeta,
  ): Promise<StreamableFile> {
    const { bytes, mime } = await this.papers.file(patient, params.id, request.requestId);
    return new StreamableFile(bytes, { type: mime, length: bytes.length });
  }
}

@Controller('patient/persons/:id')
export class HealthController {
  constructor(
    @Inject(HealthAnswers) private readonly answers: HealthAnswers,
    @Inject(FileOpenings) private readonly openings: FileOpenings,
  ) {}

  @PatientOnly()
  @Contract(patientHealth)
  @Get('health')
  health(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientHealth>,
  ): Promise<PersonHealth> {
    return this.answers.read(patient, params.id);
  }

  @PatientOnly()
  @Contract(patientHealthSave)
  @Put('health')
  save(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientHealthSave>,
    @Body() body: RequestBody<typeof patientHealthSave>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PersonHealth> {
    return this.answers.save(patient, params.id, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientHealthSharing)
  @Put('health/sharing')
  share(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientHealthSharing>,
    @Body() body: RequestBody<typeof patientHealthSharing>,
    @ClientRequest() request: RequestMeta,
  ): Promise<PersonHealth> {
    return this.answers.share(patient, params.id, body, request.requestId);
  }

  @PatientOnly()
  @Contract(patientOpenings)
  @Get('openings')
  opened(
    @CurrentPatient() patient: PatientPrincipal,
    @Param() params: RequestParams<typeof patientOpenings>,
    @Query() query: RequestQuery<typeof patientOpenings>,
  ): Promise<FileOpeningList> {
    return this.openings.list(patient, params.id, query.cursor);
  }
}
