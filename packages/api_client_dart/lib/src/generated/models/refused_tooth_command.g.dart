// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'refused_tooth_command.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

RefusedToothCommand _$RefusedToothCommandFromJson(Map<String, dynamic> json) =>
    RefusedToothCommand(
      code: $enumDecode(_$ToothRefusalCodeEnumMap, json['code']),
      commandId: json['commandId'] as String,
      reason: $enumDecodeNullable(_$ToothImpossibleEnumMap, json['reason']),
      recordIds: (json['recordIds'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      teeth: json['teeth'] as List<dynamic>,
      tooth: (json['tooth'] as num?)?.toInt(),
      consent: $enumDecodeNullable(_$ConsentStandingEnumMap, json['consent']),
      consentKind: $enumDecodeNullable(
        _$ConsentKindEnumMap,
        json['consentKind'],
      ),
      consentOn: json['consentOn'] as String?,
      treatments: (json['treatments'] as List<dynamic>?)
          ?.map((e) => ToothChargeOption.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$RefusedToothCommandToJson(
  RefusedToothCommand instance,
) => <String, dynamic>{
  'code': instance.code,
  'commandId': instance.commandId,
  'consent': ?instance.consent,
  'consentKind': ?instance.consentKind,
  'consentOn': ?instance.consentOn,
  'reason': instance.reason,
  'recordIds': instance.recordIds,
  'teeth': instance.teeth,
  'tooth': instance.tooth,
  'treatments': ?instance.treatments,
};

const _$ToothRefusalCodeEnumMap = {
  ToothRefusalCode.staleTooth: 'stale_tooth',
  ToothRefusalCode.wouldEnd: 'would_end',
  ToothRefusalCode.impossible: 'impossible',
  ToothRefusalCode.missingReason: 'missing_reason',
  ToothRefusalCode.futureDate: 'future_date',
  ToothRefusalCode.alreadyEnded: 'already_ended',
  ToothRefusalCode.earlierRefused: 'earlier_refused',
  ToothRefusalCode.earlierMissing: 'earlier_missing',
  ToothRefusalCode.visitSigned: 'visit_signed',
  ToothRefusalCode.forbidden: 'forbidden',
  ToothRefusalCode.commandIdTaken: 'command_id_taken',
  ToothRefusalCode.unknownDiagnosis: 'unknown_diagnosis',
  ToothRefusalCode.needsCharge: 'needs_charge',
  ToothRefusalCode.needsConsentAnswer: 'needs_consent_answer',
};

const _$ToothImpossibleEnumMap = {
  ToothImpossible.noTooth: 'no_tooth',
  ToothImpossible.implantHere: 'implant_here',
  ToothImpossible.extractionPlanned: 'extraction_planned',
  ToothImpossible.planReplacementFirst: 'plan_replacement_first',
  ToothImpossible.toothStillThere: 'tooth_still_there',
  ToothImpossible.milkTooth: 'milk_tooth',
  ToothImpossible.canalAlreadyTreated: 'canal_already_treated',
  ToothImpossible.noSpace: 'no_space',
  ToothImpossible.alreadyRecorded: 'already_recorded',
  ToothImpossible.needsSurfaces: 'needs_surfaces',
  ToothImpossible.needsDetail: 'needs_detail',
  ToothImpossible.notForDentition: 'not_for_dentition',
  ToothImpossible.notBeside: 'not_beside',
  ToothImpossible.notPlannable: 'not_plannable',
  ToothImpossible.wrongPlace: 'wrong_place',
  ToothImpossible.wrongStatus: 'wrong_status',
  ToothImpossible.wrongDetail: 'wrong_detail',
  ToothImpossible.toothInBridge: 'tooth_in_bridge',
  ToothImpossible.needsTwoTeeth: 'needs_two_teeth',
  ToothImpossible.notAdjacent: 'not_adjacent',
  ToothImpossible.noGap: 'no_gap',
  ToothImpossible.noAbutment: 'no_abutment',
  ToothImpossible.gapIsAbutment: 'gap_is_abutment',
  ToothImpossible.toothIsPontic: 'tooth_is_pontic',
  ToothImpossible.implantNotPlaced: 'implant_not_placed',
  ToothImpossible.wrongRole: 'wrong_role',
  ToothImpossible.stillNeeded: 'still_needed',
  ToothImpossible.unknownRecord: 'unknown_record',
  ToothImpossible.idTaken: 'id_taken',
  ToothImpossible.notAllowed: 'not_allowed',
  ToothImpossible.nothingToUndo: 'nothing_to_undo',
  ToothImpossible.nothingToSettle: 'nothing_to_settle',
  ToothImpossible.changedElsewhere: 'changed_elsewhere',
  ToothImpossible.recordedToothLost: 'recorded_tooth_lost',
  ToothImpossible.chartFull: 'chart_full',
};

const _$ConsentStandingEnumMap = {
  ConsentStanding.none: 'none',
  ConsentStanding.refused: 'refused',
  ConsentStanding.withdrawn: 'withdrawn',
  ConsentStanding.old: 'old',
};

const _$ConsentKindEnumMap = {
  ConsentKind.general: 'general',
  ConsentKind.extraction: 'extraction',
  ConsentKind.rootCanal: 'root_canal',
  ConsentKind.implant: 'implant',
  ConsentKind.orthodontics: 'orthodontics',
  ConsentKind.whitening: 'whitening',
};
