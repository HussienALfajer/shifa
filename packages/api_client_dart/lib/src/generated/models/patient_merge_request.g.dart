// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_merge_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientMergeRequest _$PatientMergeRequestFromJson(Map<String, dynamic> json) =>
    PatientMergeRequest(
      choices: (json['choices'] as Map<String, dynamic>).map(
        (k, e) => MapEntry(k, $enumDecode(_$MergeSideEnumMap, e)),
      ),
      expectedUpdatedAt: MergeStamps.fromJson(
        json['expectedUpdatedAt'] as Map<String, dynamic>,
      ),
      otherId: json['otherId'] as String,
    );

Map<String, dynamic> _$PatientMergeRequestToJson(
  PatientMergeRequest instance,
) => <String, dynamic>{
  'choices': instance.choices,
  'expectedUpdatedAt': instance.expectedUpdatedAt,
  'otherId': instance.otherId,
};

const _$MergeSideEnumMap = {MergeSide.keep: 'keep', MergeSide.other: 'other'};
