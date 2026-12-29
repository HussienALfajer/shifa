// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ready_treatments.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ReadyTreatments _$ReadyTreatmentsFromJson(Map<String, dynamic> json) =>
    ReadyTreatments(
      items: (json['items'] as List<dynamic>)
          .map((e) => ReadyTreatment.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ReadyTreatmentsToJson(ReadyTreatments instance) =>
    <String, dynamic>{'items': instance.items};
