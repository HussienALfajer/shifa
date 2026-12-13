// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'commission_doctor.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CommissionDoctor _$CommissionDoctorFromJson(Map<String, dynamic> json) =>
    CommissionDoctor(
      branchNames: (json['branchNames'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      collectedSinceJoin: (json['collectedSinceJoin'] as List<dynamic>)
          .map((e) => Money.fromJson(e as Map<String, dynamic>))
          .toList(),
      current: json['current'] == null
          ? null
          : CommissionRule.fromJson(json['current'] as Map<String, dynamic>),
      history: (json['history'] as List<dynamic>)
          .map((e) => CommissionRule.fromJson(e as Map<String, dynamic>))
          .toList(),
      joinedAt: json['joinedAt'] as String,
      memberId: json['memberId'] as String,
      name: json['name'] as String,
      specialty: json['specialty'] as String?,
    );

Map<String, dynamic> _$CommissionDoctorToJson(CommissionDoctor instance) =>
    <String, dynamic>{
      'branchNames': instance.branchNames,
      'collectedSinceJoin': instance.collectedSinceJoin,
      'current': instance.current,
      'history': instance.history,
      'joinedAt': instance.joinedAt,
      'memberId': instance.memberId,
      'name': instance.name,
      'specialty': instance.specialty,
    };
