// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_walk_in_options.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueWalkInOptions _$QueueWalkInOptionsFromJson(Map<String, dynamic> json) =>
    QueueWalkInOptions(
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => QueueWalkInDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$QueueWalkInOptionsToJson(QueueWalkInOptions instance) =>
    <String, dynamic>{'doctors': instance.doctors};
