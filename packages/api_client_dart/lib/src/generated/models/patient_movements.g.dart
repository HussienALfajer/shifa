// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_movements.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientMovements _$PatientMovementsFromJson(Map<String, dynamic> json) =>
    PatientMovements(
      items: (json['items'] as List<dynamic>)
          .map((e) => PatientMovement.fromJson(e as Map<String, dynamic>))
          .toList(),
      nextCursor: json['nextCursor'] as String?,
    );

Map<String, dynamic> _$PatientMovementsToJson(PatientMovements instance) =>
    <String, dynamic>{
      'items': instance.items,
      'nextCursor': instance.nextCursor,
    };
