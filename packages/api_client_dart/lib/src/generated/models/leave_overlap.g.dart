// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_overlap.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveOverlap _$LeaveOverlapFromJson(Map<String, dynamic> json) => LeaveOverlap(
  doctorName: json['doctorName'] as String,
  documentId: json['documentId'] as String,
  from: json['from'] as String,
  number: json['number'] as DocumentNumber,
  to: json['to'] as String,
);

Map<String, dynamic> _$LeaveOverlapToJson(LeaveOverlap instance) =>
    <String, dynamic>{
      'doctorName': instance.doctorName,
      'documentId': instance.documentId,
      'from': instance.from,
      'number': instance.number,
      'to': instance.to,
    };
