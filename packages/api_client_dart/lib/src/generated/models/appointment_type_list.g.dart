// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'appointment_type_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppointmentTypeList _$AppointmentTypeListFromJson(Map<String, dynamic> json) =>
    AppointmentTypeList(
      counts: AppointmentTypeCounts.fromJson(
        json['counts'] as Map<String, dynamic>,
      ),
      items: (json['items'] as List<dynamic>)
          .map((e) => AppointmentType.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$AppointmentTypeListToJson(
  AppointmentTypeList instance,
) => <String, dynamic>{'counts': instance.counts, 'items': instance.items};
