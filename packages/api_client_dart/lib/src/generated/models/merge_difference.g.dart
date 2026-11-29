// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'merge_difference.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MergeDifference _$MergeDifferenceFromJson(Map<String, dynamic> json) =>
    MergeDifference(
      field: $enumDecode(_$MergeFieldEnumMap, json['field']),
      keepValue: json['keepValue'] as String?,
      otherValue: json['otherValue'] as String?,
      keepEstimated: json['keepEstimated'] as bool?,
      otherEstimated: json['otherEstimated'] as bool?,
    );

Map<String, dynamic> _$MergeDifferenceToJson(MergeDifference instance) =>
    <String, dynamic>{
      'field': instance.field,
      'keepEstimated': ?instance.keepEstimated,
      'keepValue': instance.keepValue,
      'otherEstimated': ?instance.otherEstimated,
      'otherValue': instance.otherValue,
    };

const _$MergeFieldEnumMap = {
  MergeField.givenName: 'givenName',
  MergeField.fatherName: 'fatherName',
  MergeField.familyName: 'familyName',
  MergeField.motherName: 'motherName',
  MergeField.contactPhone: 'contactPhone',
  MergeField.secondPhone: 'secondPhone',
  MergeField.sex: 'sex',
  MergeField.birthDate: 'birthDate',
  MergeField.previousFileNumber: 'previousFileNumber',
};
