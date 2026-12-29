// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'patient_plans.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PatientPlans _$PatientPlansFromJson(Map<String, dynamic> json) => PatientPlans(
  free: (json['free'] as List<dynamic>)
      .map((e) => FreeRecord.fromJson(e as Map<String, dynamic>))
      .toList(),
  held: (json['held'] as List<dynamic>)
      .map((e) => HeldRecord.fromJson(e as Map<String, dynamic>))
      .toList(),
  mayWrite: json['mayWrite'] as bool,
  plans: (json['plans'] as List<dynamic>)
      .map((e) => DentalPlan.fromJson(e as Map<String, dynamic>))
      .toList(),
  treatments: (json['treatments'] as List<dynamic>)
      .map((e) => PlanTreatment.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PatientPlansToJson(PatientPlans instance) =>
    <String, dynamic>{
      'free': instance.free,
      'held': instance.held,
      'mayWrite': instance.mayWrite,
      'plans': instance.plans,
      'treatments': instance.treatments,
    };
