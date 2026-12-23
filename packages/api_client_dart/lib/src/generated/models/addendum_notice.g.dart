// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'addendum_notice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddendumNotice _$AddendumNoticeFromJson(Map<String, dynamic> json) =>
    AddendumNotice(
      addendumId: json['addendumId'] as String,
      at: DateTime.parse(json['at'] as String),
      authorName: json['authorName'] as String,
      patient: UnsignedPatient.fromJson(
        json['patient'] as Map<String, dynamic>,
      ),
      reason: $enumDecode(_$AddendumReasonEnumMap, json['reason']),
      visitId: json['visitId'] as String,
    );

Map<String, dynamic> _$AddendumNoticeToJson(AddendumNotice instance) =>
    <String, dynamic>{
      'addendumId': instance.addendumId,
      'at': instance.at.toIso8601String(),
      'authorName': instance.authorName,
      'patient': instance.patient,
      'reason': instance.reason,
      'visitId': instance.visitId,
    };

const _$AddendumReasonEnumMap = {
  AddendumReason.correction: 'correction',
  AddendumReason.lateEntry: 'late_entry',
  AddendumReason.result: 'result',
  AddendumReason.other: 'other',
};
