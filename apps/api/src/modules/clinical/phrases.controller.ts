// «عباراتي» (spec A-07 criteria 6, 41; slice A-07-06; the screen contract's «عباراتي» rows), for
// `clinical.notes.write` (the doctor). Every route acts on the signed-in person's own phrases.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  type DoctorPhrase,
  mePhraseAdd,
  mePhraseChange,
  mePhraseRemove,
  mePhraseRestore,
  mePhrases,
  mePhrasesOrder,
  mePhraseUsed,
  mePlatformPhraseHide,
  mePlatformPhraseShow,
  type PhraseBook,
  type RequestBody,
  type RequestParams,
  type RequestQuery,
} from '@shifa/contracts';
import { CurrentScope, type RequestScope, RequirePermission } from '../../access/index.ts';
import { Contract } from '../../platform/contract/index.ts';
import { PhrasesService } from './phrases.service.ts';

@Controller('me/phrases')
export class PhrasesController {
  constructor(@Inject(PhrasesService) private readonly phrases: PhrasesService) {}

  @RequirePermission('clinical.notes.write')
  @Contract(mePhrases)
  @Get()
  book(
    @Query() query: RequestQuery<typeof mePhrases>,
    @CurrentScope() scope: RequestScope,
  ): Promise<PhraseBook> {
    return this.phrases.book(scope, query.template);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePhraseAdd)
  @HttpCode(200)
  @Post()
  add(
    @Body() body: RequestBody<typeof mePhraseAdd>,
    @CurrentScope() scope: RequestScope,
  ): Promise<DoctorPhrase> {
    return this.phrases.add(scope, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePhrasesOrder)
  @HttpCode(204)
  @Put('order')
  order(
    @Body() body: RequestBody<typeof mePhrasesOrder>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.phrases.order(scope, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePhraseChange)
  @Patch(':id')
  change(
    @Param() params: RequestParams<typeof mePhraseChange>,
    @Body() body: RequestBody<typeof mePhraseChange>,
    @CurrentScope() scope: RequestScope,
  ): Promise<DoctorPhrase> {
    return this.phrases.change(scope, params.id, body);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePhraseRemove)
  @HttpCode(204)
  @Delete(':id')
  remove(
    @Param() params: RequestParams<typeof mePhraseRemove>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.phrases.remove(scope, params.id);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePhraseRestore)
  @HttpCode(200)
  @Post(':id/restore')
  restore(
    @Param() params: RequestParams<typeof mePhraseRestore>,
    @CurrentScope() scope: RequestScope,
  ): Promise<DoctorPhrase> {
    return this.phrases.restore(scope, params.id);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePhraseUsed)
  @HttpCode(204)
  @Post(':id/used')
  used(
    @Param() params: RequestParams<typeof mePhraseUsed>,
    @Body() body: RequestBody<typeof mePhraseUsed>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.phrases.used(scope, params.id, body.commandId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePlatformPhraseHide)
  @HttpCode(204)
  @Put('platform/:phraseId/hidden')
  hide(
    @Param() params: RequestParams<typeof mePlatformPhraseHide>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.phrases.hide(scope, params.phraseId);
  }

  @RequirePermission('clinical.notes.write')
  @Contract(mePlatformPhraseShow)
  @HttpCode(204)
  @Delete('platform/:phraseId/hidden')
  show(
    @Param() params: RequestParams<typeof mePlatformPhraseShow>,
    @CurrentScope() scope: RequestScope,
  ): Promise<void> {
    return this.phrases.show(scope, params.phraseId);
  }
}
