// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'last_prescription.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LastPrescription _$LastPrescriptionFromJson(Map<String, dynamic> json) =>
    LastPrescription(
      doctorName: json['doctorName'] as String,
      documentId: json['documentId'] as String,
      issuedAt: DateTime.parse(json['issuedAt'] as String),
      lines: (json['lines'] as List<dynamic>)
          .map((e) => RxLineContent.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$LastPrescriptionToJson(LastPrescription instance) =>
    <String, dynamic>{
      'doctorName': instance.doctorName,
      'documentId': instance.documentId,
      'issuedAt': instance.issuedAt.toIso8601String(),
      'lines': instance.lines,
    };
