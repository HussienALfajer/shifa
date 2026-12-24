// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'take_task.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TakeTask _$TakeTaskFromJson(Map<String, dynamic> json) => TakeTask(
  expectVersion: (json['expectVersion'] as num).toInt(),
  takeOver: json['takeOver'] as bool?,
);

Map<String, dynamic> _$TakeTaskToJson(TakeTask instance) => <String, dynamic>{
  'expectVersion': instance.expectVersion,
  'takeOver': ?instance.takeOver,
};
