// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'history_confirmation.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HistoryConfirmation _$HistoryConfirmationFromJson(Map<String, dynamic> json) =>
    HistoryConfirmation(
      at: DateTime.parse(json['at'] as String),
      byName: json['byName'] as String?,
    );

Map<String, dynamic> _$HistoryConfirmationToJson(
  HistoryConfirmation instance,
) => <String, dynamic>{
  'at': instance.at.toIso8601String(),
  'byName': instance.byName,
};
